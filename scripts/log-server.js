#!/usr/bin/env node
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const LOGS_DIR = path.join(ROOT, 'logs');
const UNIFIED_LOG_PATH = path.join(LOGS_DIR, 'islandX-plays.log');
const PORT = Number(process.env.PORT || 4173);
const HOST = '127.0.0.1';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.log': 'text/plain; charset=utf-8'
};

function ensureLogsDir() {
  if (!fs.existsSync(LOGS_DIR)) fs.mkdirSync(LOGS_DIR, { recursive: true });
}

function sanitizeRunId(raw) {
  const cleaned = String(raw || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
  return cleaned || ('IX-UNKNOWN-' + Date.now());
}

function upsertRunBlock(existingText, runId, report) {
  const startMarker = '=== [RUN ' + runId + '] ===';
  const endMarker = '=== [END ' + runId + '] ===';
  const block = startMarker + '\n' + String(report || '').trim() + '\n' + endMarker;
  const text = String(existingText || '');
  const startIdx = text.indexOf(startMarker);
  if (startIdx >= 0) {
    const endIdx = text.indexOf(endMarker, startIdx);
    if (endIdx >= 0) {
      return text.slice(0, startIdx) + block + text.slice(endIdx + endMarker.length);
    }
  }
  const trimmed = text.trimEnd();
  return (trimmed ? (trimmed + '\n\n') : '') + block + '\n';
}

function handleRunLogPost(req, res) {
  let body = '';
  let aborted = false;
  req.on('data', chunk => {
    body += chunk;
    if (body.length > 5 * 1024 * 1024) {
      aborted = true;
      res.writeHead(413, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: 'Payload too large' }));
      req.destroy();
    }
  });
  req.on('end', () => {
    if (aborted) return;
    try {
      const payload = JSON.parse(body || '{}');
      ensureLogsDir();
      const runId = sanitizeRunId(payload.runId);
      const report = typeof payload.report === 'string' ? payload.report : JSON.stringify(payload, null, 2);
      const existing = fs.existsSync(UNIFIED_LOG_PATH) ? fs.readFileSync(UNIFIED_LOG_PATH, 'utf8') : '';
      const updated = upsertRunBlock(existing, runId, report);
      fs.writeFileSync(UNIFIED_LOG_PATH, updated, 'utf8');
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, file: 'logs/islandX-plays.log', runId: runId }));
    } catch (err) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: String((err && err.message) || err) }));
    }
  });
}

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  if (req.method === 'POST' && urlPath === '/api/run-log') {
    handleRunLogPost(req, res);
    return;
  }
  if (req.method === 'GET' && urlPath === '/api/run-logs') {
    ensureLogsDir();
    const body = fs.existsSync(UNIFIED_LOG_PATH) ? fs.readFileSync(UNIFIED_LOG_PATH, 'utf8') : '';
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(body);
    return;
  }

  let rel = decodeURIComponent(urlPath === '/' ? '/index.html' : urlPath);
  const abs = path.normalize(path.join(ROOT, rel));
  if (!abs.startsWith(ROOT)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }
  if (!fs.existsSync(abs) || fs.statSync(abs).isDirectory()) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }
  const ext = path.extname(abs).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  fs.createReadStream(abs).pipe(res);
});

ensureLogsDir();
server.listen(PORT, HOST, () => {
  console.log('[islandX log-server] http://' + HOST + ':' + PORT + '  (single log -> ' + UNIFIED_LOG_PATH + ')');
});
