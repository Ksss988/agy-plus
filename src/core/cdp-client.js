const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const net = require('net');
const crypto = require('crypto');

function fetchJson(url, timeoutMs = 2000) {
  return new Promise((resolve, reject) => {
    const req = http.get(url, { timeout: timeoutMs }, (res) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => {
        body += chunk;
      });
      res.on('end', () => {
        try {
          resolve(JSON.parse(body));
        } catch (err) {
          reject(err);
        }
      });
    });
    req.on('error', reject);
    req.on('timeout', () => {
      req.destroy(new Error('HTTP request timeout'));
    });
  });
}

function packClientFrame(text) {
  const payload = Buffer.from(text, 'utf8');
  const maskKey = crypto.randomBytes(4);
  let header;

  if (payload.length < 126) {
    header = Buffer.alloc(2);
    header[0] = 0x81;
    header[1] = 0x80 | payload.length;
  } else if (payload.length < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x81;
    header[1] = 0x80 | 126;
    header.writeUInt16BE(payload.length, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x81;
    header[1] = 0x80 | 127;
    header.writeBigUInt64BE(BigInt(payload.length), 2);
  }

  const maskedPayload = Buffer.alloc(payload.length);
  for (let i = 0; i < payload.length; i++) {
    maskedPayload[i] = payload[i] ^ maskKey[i & 3];
  }
  return Buffer.concat([header, maskKey, maskedPayload]);
}

function executeCdpBatch(wsEndpoint, commandList, timeoutMs = 4000) {
  return new Promise((resolve, reject) => {
    const targetUrl = new URL(wsEndpoint);
    const secKey = crypto.randomBytes(16).toString('base64');
    const sock = net.connect(Number(targetUrl.port), targetUrl.hostname || '127.0.0.1');

    const timeoutHandle = setTimeout(() => {
      sock.destroy();
      reject(new Error('CDP session timeout'));
    }, timeoutMs);

    let upgraded = false;
    let rxBuffer = Buffer.alloc(0);
    const awaitingIds = new Set(commandList.map((_, idx) => idx + 1));
    const responseMap = {};

    sock.on('connect', () => {
      const handshake = [
        `GET ${targetUrl.pathname}${targetUrl.search || ''} HTTP/1.1`,
        `Host: ${targetUrl.host}`,
        'Upgrade: websocket',
        'Connection: Upgrade',
        `Sec-WebSocket-Key: ${secKey}`,
        'Sec-WebSocket-Version: 13',
        '',
        ''
      ].join('\r\n');
      sock.write(handshake);
    });

    sock.on('data', (chunk) => {
      rxBuffer = Buffer.concat([rxBuffer, chunk]);

      if (!upgraded) {
        const boundary = rxBuffer.indexOf('\r\n\r\n');
        if (boundary === -1) return;
        const statusHeader = rxBuffer.slice(0, boundary).toString('utf8');
        if (!statusHeader.startsWith('HTTP/1.1 101')) {
          clearTimeout(timeoutHandle);
          sock.destroy();
          return reject(new Error(`CDP handshake rejected: ${statusHeader.split('\r\n')[0]}`));
        }
        upgraded = true;
        rxBuffer = rxBuffer.slice(boundary + 4);

        commandList.forEach((item, index) => {
          const packet = JSON.stringify({
            id: index + 1,
            method: item.method,
            params: item.params || {}
          });
          sock.write(packClientFrame(packet));
        });
      }

      while (rxBuffer.length >= 2) {
        let length = rxBuffer[1] & 0x7f;
        let cursor = 2;
        if (length === 126) {
          if (rxBuffer.length < 4) return;
          length = rxBuffer.readUInt16BE(2);
          cursor = 4;
        } else if (length === 127) {
          if (rxBuffer.length < 10) return;
          length = Number(rxBuffer.readBigUInt64BE(2));
          cursor = 10;
        }
        if (rxBuffer.length < cursor + length) return;

        const messageStr = rxBuffer.slice(cursor, cursor + length).toString('utf8');
        rxBuffer = rxBuffer.slice(cursor + length);

        try {
          const parsed = JSON.parse(messageStr);
          if (parsed.id && awaitingIds.has(parsed.id)) {
            awaitingIds.delete(parsed.id);
            responseMap[parsed.id] = parsed;
            if (awaitingIds.size === 0) {
              clearTimeout(timeoutHandle);
              sock.destroy();
              resolve(responseMap);
              return;
            }
          }
        } catch {
          // Ignore non-JSON frames or CDP event broadcasts
        }
      }
    });

    sock.on('error', (err) => {
      clearTimeout(timeoutHandle);
      reject(err);
    });
  });
}

function getDevToolsActivePortFiles() {
  const home = os.homedir();
  const candidates = [];
  if (process.platform === 'win32') {
    const appData = process.env.APPDATA || path.join(home, 'AppData', 'Roaming');
    candidates.push(path.join(appData, 'Antigravity', 'DevToolsActivePort'));
  } else if (process.platform === 'darwin') {
    candidates.push(
      path.join(home, 'Library', 'Application Support', 'Antigravity', 'DevToolsActivePort')
    );
  } else {
    const xdg = process.env.XDG_CONFIG_HOME || path.join(home, '.config');
    candidates.push(path.join(xdg, 'Antigravity', 'DevToolsActivePort'));
  }
  return candidates;
}

function readDevToolsActivePort() {
  for (const file of getDevToolsActivePortFiles()) {
    try {
      if (!fs.existsSync(file)) continue;
      const firstLine = fs.readFileSync(file, 'utf8').trim().split(/\r?\n/)[0];
      const port = Number(firstLine);
      if (Number.isInteger(port) && port > 0 && port <= 65535) {
        return port;
      }
    } catch {}
  }
  return null;
}

function filterInspectablePages(targets) {
  if (!Array.isArray(targets)) return [];
  return targets.filter((target) => {
    if (!target || !target.webSocketDebuggerUrl || target.type !== 'page') {
      return false;
    }
    const url = String(target.url || '');
    if (url.startsWith('devtools://') || url.startsWith('data:')) {
      return false;
    }
    return url.includes('127.0.0.1') || url.includes('localhost') || url.includes('workbench');
  });
}

async function discoverInspectablePages(preferredPort = 9229) {
  const dynamicPort = readDevToolsActivePort();
  const portCandidates = [...new Set([dynamicPort, Number(preferredPort) || 9229].filter(Boolean))];

  for (const port of portCandidates) {
    try {
      const targets = await fetchJson(`http://127.0.0.1:${port}/json`, 900);
      if (Array.isArray(targets)) {
        return {
          connected: true,
          activePort: port,
          pages: filterInspectablePages(targets)
        };
      }
    } catch {}
  }

  return {
    connected: false,
    activePort: null,
    pages: []
  };
}

async function listInspectablePages(cdpPort) {
  const res = await discoverInspectablePages(cdpPort);
  if (!res.connected) {
    throw new Error(`No active CDP endpoint found (checked DevToolsActivePort and ${cdpPort})`);
  }
  return res.pages;
}

module.exports = {
  fetchJson,
  executeCdpBatch,
  readDevToolsActivePort,
  discoverInspectablePages,
  listInspectablePages
};
