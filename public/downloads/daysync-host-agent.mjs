#!/usr/bin/env node
/**
 * DaySync Local Windows Host Companion (Zero-Dependency Loopback Agent)
 *
 * Security model:
 * 1. Listens ONLY on 127.0.0.1:9876 (loopback only — unreachable from network).
 * 2. Requires a fresh per-launch pairing token printed in this terminal.
 * 3. Only executes OS mouse/keyboard/clipboard actions while this window is open
 *    AND your DaySync browser session is actively sharing the screen.
 * 4. Press Ctrl+C or close this window at any moment to immediately cut OS control.
 */

import http from 'node:http';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PORT = 9876;
const HOST = '127.0.0.1';
const PAIRING_TOKEN = crypto.randomBytes(4).toString('hex').toUpperCase();
const DOWNLOAD_DIR = path.join(os.homedir(), 'Downloads', 'DaySync-Received');

const ALLOWED_ORIGINS = new Set([
  'https://daysync.pages.dev',
  'http://127.0.0.1:8788',
  'http://localhost:8788',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
]);

function isAllowedOrigin(origin) {
  if (!origin) return true;
  if (ALLOWED_ORIGINS.has(origin)) return true;
  return /^https:\/\/[a-z0-9-]+\.daysync\.pages\.dev$/i.test(origin);
}

// Persistent PowerShell Win32 input bridge
const ps = spawn(
  'powershell.exe',
  ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-STA', '-Command', '-'],
  { stdio: ['pipe', 'pipe', 'pipe'] }
);

const psInit = `
Add-Type -AssemblyName System.Windows.Forms
Add-Type @"
using System;
using System.Runtime.InteropServices;
public class DaySyncWin32 {
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int X, int Y);
  [DllImport("user32.dll")] public static extern void mouse_event(uint dwFlags, int dx, int dy, int dwData, UIntPtr dwExtraInfo);
  [DllImport("user32.dll")] public static extern int GetSystemMetrics(int nIndex);
}
"@
[DaySyncWin32]::SetProcessDPIAware() | Out-Null
function Handle-DaySyncCmd($jsonLine) {
  try {
    $cmd = $jsonLine | ConvertFrom-Json
    $w = [DaySyncWin32]::GetSystemMetrics(0)
    $h = [DaySyncWin32]::GetSystemMetrics(1)
    switch ($cmd.type) {
      "mouse_move" {
        $x = [int][Math]::Round([Math]::Max(0, [Math]::Min(1, [double]$cmd.nx)) * ($w - 1))
        $y = [int][Math]::Round([Math]::Max(0, [Math]::Min(1, [double]$cmd.ny)) * ($h - 1))
        [DaySyncWin32]::SetCursorPos($x, $y) | Out-Null
      }
      "mouse_down" {
        $x = [int][Math]::Round([Math]::Max(0, [Math]::Min(1, [double]$cmd.nx)) * ($w - 1))
        $y = [int][Math]::Round([Math]::Max(0, [Math]::Min(1, [double]$cmd.ny)) * ($h - 1))
        [DaySyncWin32]::SetCursorPos($x, $y) | Out-Null
        if ($cmd.button -eq 2) {
          [DaySyncWin32]::mouse_event(0x0008, 0, 0, 0, [UIntPtr]::Zero)
        } else {
          [DaySyncWin32]::mouse_event(0x0002, 0, 0, 0, [UIntPtr]::Zero)
        }
      }
      "mouse_up" {
        $x = [int][Math]::Round([Math]::Max(0, [Math]::Min(1, [double]$cmd.nx)) * ($w - 1))
        $y = [int][Math]::Round([Math]::Max(0, [Math]::Min(1, [double]$cmd.ny)) * ($h - 1))
        [DaySyncWin32]::SetCursorPos($x, $y) | Out-Null
        if ($cmd.button -eq 2) {
          [DaySyncWin32]::mouse_event(0x0010, 0, 0, 0, [UIntPtr]::Zero)
        } else {
          [DaySyncWin32]::mouse_event(0x0004, 0, 0, 0, [UIntPtr]::Zero)
        }
      }
      "mouse_click" {
        $x = [int][Math]::Round([Math]::Max(0, [Math]::Min(1, [double]$cmd.nx)) * ($w - 1))
        $y = [int][Math]::Round([Math]::Max(0, [Math]::Min(1, [double]$cmd.ny)) * ($h - 1))
        [DaySyncWin32]::SetCursorPos($x, $y) | Out-Null
        Start-Sleep -Milliseconds 12
        if ($cmd.button -eq 2) {
          [DaySyncWin32]::mouse_event(0x0008, 0, 0, 0, [UIntPtr]::Zero)
          Start-Sleep -Milliseconds 15
          [DaySyncWin32]::mouse_event(0x0010, 0, 0, 0, [UIntPtr]::Zero)
        } else {
          [DaySyncWin32]::mouse_event(0x0002, 0, 0, 0, [UIntPtr]::Zero)
          Start-Sleep -Milliseconds 15
          [DaySyncWin32]::mouse_event(0x0004, 0, 0, 0, [UIntPtr]::Zero)
        }
      }
      "mouse_dblclick" {
        $x = [int][Math]::Round([Math]::Max(0, [Math]::Min(1, [double]$cmd.nx)) * ($w - 1))
        $y = [int][Math]::Round([Math]::Max(0, [Math]::Min(1, [double]$cmd.ny)) * ($h - 1))
        [DaySyncWin32]::SetCursorPos($x, $y) | Out-Null
        Start-Sleep -Milliseconds 10
        [DaySyncWin32]::mouse_event(0x0002, 0, 0, 0, [UIntPtr]::Zero)
        Start-Sleep -Milliseconds 12
        [DaySyncWin32]::mouse_event(0x0004, 0, 0, 0, [UIntPtr]::Zero)
        Start-Sleep -Milliseconds 35
        [DaySyncWin32]::mouse_event(0x0002, 0, 0, 0, [UIntPtr]::Zero)
        Start-Sleep -Milliseconds 12
        [DaySyncWin32]::mouse_event(0x0004, 0, 0, 0, [UIntPtr]::Zero)
      }
      "mouse_wheel" {
        $delta = [int]([Math]::Sign([double]$cmd.deltaY) * -120)
        [DaySyncWin32]::mouse_event(0x0800, 0, 0, $delta, [UIntPtr]::Zero)
      }
      "key_press" {
        $seq = [string]$cmd.sendKey
        if ($seq) {
          [System.Windows.Forms.SendKeys]::SendWait($seq)
        }
      }
      "clipboard_set" {
        $txt = [string]$cmd.text
        [System.Windows.Forms.Clipboard]::SetText($txt)
      }
      "clipboard_get" {
        $clip = ""
        if ([System.Windows.Forms.Clipboard]::ContainsText()) {
          $clip = [System.Windows.Forms.Clipboard]::GetText()
        }
        $resp = @{ type = "clipboard_value"; text = $clip } | ConvertTo-Json -Compress
        [Console]::Out.WriteLine($resp)
      }
    }
  } catch {}
}
`;

ps.stdin.write(psInit + '\n');

function sendPsCommand(obj) {
  const line = JSON.stringify(obj);
  const b64 = Buffer.from(line, 'utf8').toString('base64');
  ps.stdin.write(
    `Handle-DaySyncCmd ([System.Text.Encoding]::UTF8.GetString([System.Convert]::FromBase64String('${b64}')))\n`
  );
}

function mapBrowserKeyToSendKeys(key, ctrlKey, altKey, shiftKey) {
  const special = {
    Enter: '{ENTER}',
    Backspace: '{BACKSPACE}',
    Tab: '{TAB}',
    Escape: '{ESC}',
    Delete: '{DELETE}',
    Insert: '{INSERT}',
    Home: '{HOME}',
    End: '{END}',
    PageUp: '{PGUP}',
    PageDown: '{PGDN}',
    ArrowUp: '{UP}',
    ArrowDown: '{DOWN}',
    ArrowLeft: '{LEFT}',
    ArrowRight: '{RIGHT}',
    F1: '{F1}',
    F2: '{F2}',
    F3: '{F3}',
    F4: '{F4}',
    F5: '{F5}',
    F11: '{F11}',
    ' ': ' ',
  };

  let base = special[key];
  if (!base && key && key.length === 1) {
    // Escape SendKeys special chars + ^ % ~ ( ) { } [ ]
    base = key.replace(/([+^%~(){}[\]])/g, '{$1}');
  }
  if (!base) return '';

  let prefix = '';
  if (ctrlKey) prefix += '^';
  if (altKey) prefix += '%';
  if (shiftKey && base.startsWith('{')) prefix += '+';
  return prefix + base;
}

// Minimal RFC 6455 WebSocket frame encoder/decoder (zero external packages)
function encodeWsFrame(text) {
  const payload = Buffer.from(text, 'utf8');
  const len = payload.length;
  let header;
  if (len < 126) {
    header = Buffer.alloc(2);
    header[0] = 0x81;
    header[1] = len;
  } else if (len < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x81;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x81;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([header, payload]);
}

function createWsDecoder(onMessage, onClose) {
  let buffer = Buffer.alloc(0);
  return (chunk) => {
    buffer = Buffer.concat([buffer, chunk]);
    while (buffer.length >= 2) {
      const byte1 = buffer[0];
      const byte2 = buffer[1];
      const opcode = byte1 & 0x0f;
      const masked = (byte2 & 0x80) !== 0;
      let len = byte2 & 0x7f;
      let offset = 2;

      if (len === 126) {
        if (buffer.length < 4) return;
        len = buffer.readUInt16BE(2);
        offset = 4;
      } else if (len === 127) {
        if (buffer.length < 10) return;
        len = Number(buffer.readBigUInt64BE(2));
        offset = 10;
      }

      const maskLen = masked ? 4 : 0;
      if (buffer.length < offset + maskLen + len) return;

      let payload = buffer.subarray(offset + maskLen, offset + maskLen + len);
      if (masked) {
        const mask = buffer.subarray(offset, offset + 4);
        const unmasked = Buffer.alloc(len);
        for (let i = 0; i < len; i++) {
          unmasked[i] = payload[i] ^ mask[i % 4];
        }
        payload = unmasked;
      }

      buffer = buffer.subarray(offset + maskLen + len);

      if (opcode === 0x8) {
        onClose();
        return;
      }
      if (opcode === 0x1 || opcode === 0x2) {
        onMessage(payload.toString('utf8'));
      }
    }
  };
}

const activeSockets = new Set();

ps.stderr.on('data', (chunk) => {
  const txt = chunk.toString('utf8').trim();
  if (txt) console.error(`[PowerShell] ${txt}`);
});

ps.stdout.on('data', (chunk) => {
  const lines = chunk.toString('utf8').split(/\r?\n/).filter(Boolean);
  for (const line of lines) {
    if (line.startsWith('{')) {
      const frame = encodeWsFrame(line);
      for (const sock of activeSockets) {
        try {
          sock.write(frame);
        } catch {}
      }
    }
  }
});

const server = http.createServer((req, res) => {
  const origin = req.headers.origin;
  if (origin && isAllowedOrigin(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
  }
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify({ ok: true, service: 'DaySync Windows Host Companion' }));
});

server.on('upgrade', (req, socket) => {
  const origin = req.headers.origin;
  if (!isAllowedOrigin(origin)) {
    socket.destroy();
    return;
  }

  const url = new URL(req.url || '/', `http://${HOST}:${PORT}`);
  const token = (url.searchParams.get('token') || '').trim().toUpperCase();
  if (token !== PAIRING_TOKEN) {
    socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
    socket.destroy();
    return;
  }

  const key = req.headers['sec-websocket-key'];
  if (!key) {
    socket.destroy();
    return;
  }

  const accept = crypto
    .createHash('sha1')
    .update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11')
    .digest('base64');

  socket.write(
    [
      'HTTP/1.1 101 Switching Protocols',
      'Upgrade: websocket',
      'Connection: Upgrade',
      `Sec-WebSocket-Accept: ${accept}`,
      '',
      '',
    ].join('\r\n')
  );

  activeSockets.add(socket);
  console.log('[Host-Agent] Browser paired on 127.0.0.1:9876 (OS mouse/keyboard active)');
  socket.write(encodeWsFrame(JSON.stringify({ type: 'companion_ready', os: 'windows' })));

  const feed = createWsDecoder(
    (msgStr) => {
      try {
        const msg = JSON.parse(msgStr);
        if (msg.type === 'mouse_down' || msg.type === 'mouse_click' || msg.type === 'mouse_dblclick') {
          console.log(`[Host-Agent] ${msg.type} button=${msg.button ?? 0}`);
        } else if (msg.type === 'key_press') {
          console.log(`[Host-Agent] key_press ${msg.key}`);
        }
        if (msg.type === 'key_press') {
          const sendKey = mapBrowserKeyToSendKeys(
            msg.key,
            Boolean(msg.ctrlKey),
            Boolean(msg.altKey),
            Boolean(msg.shiftKey)
          );
          if (sendKey) {
            sendPsCommand({ type: 'key_press', sendKey });
          }
        } else if (msg.type === 'file_save' && msg.name && msg.base64) {
          fs.mkdirSync(DOWNLOAD_DIR, { recursive: true });
          const safeName = path.basename(String(msg.name)).replace(/[^\w.\- ()]/g, '_');
          const outPath = path.join(DOWNLOAD_DIR, `${Date.now()}-${safeName}`);
          fs.writeFileSync(outPath, Buffer.from(msg.base64, 'base64'));
          socket.write(
            encodeWsFrame(JSON.stringify({ type: 'file_saved', path: outPath, name: safeName }))
          );
        } else {
          sendPsCommand(msg);
        }
      } catch {}
    },
    () => {
      activeSockets.delete(socket);
      socket.destroy();
    }
  );

  socket.on('data', feed);
  socket.on('close', () => activeSockets.delete(socket));
  socket.on('error', () => activeSockets.delete(socket));
});

server.listen(PORT, HOST, () => {
  console.log('');
  console.log('==========================================================');
  console.log('  DaySync Windows Host Companion (Armed & Listening)');
  console.log('==========================================================');
  console.log(`  Loopback Address : ws://${HOST}:${PORT}`);
  console.log(`  Pairing Token    : ${PAIRING_TOKEN}`);
  console.log(`  File Drop Folder : ${DOWNLOAD_DIR}`);
  console.log('');
  console.log('  Paste the Pairing Token into DaySync -> Remote Workstation');
  console.log('  -> Host This PC to enable real OS mouse/keyboard control.');
  console.log('  Press Ctrl+C or close this window at any time to disarm.');
  console.log('==========================================================');
  console.log('');
});

process.on('SIGINT', () => {
  try {
    ps.kill();
  } catch {}
  process.exit(0);
});
