import path from 'node:path';

function commandText(command) {
  if (typeof command !== 'string') return '';
  const shell = /^(?:"([^"]+)"|'([^']+)'|(\S+))\s+(?:-command|-lc|\/c)\s+/i.exec(command);
  if (!shell || !/^(?:powershell|pwsh|bash|sh|cmd)(?:\.exe)?$/i.test(path.win32.basename(shell[1] ?? shell[2] ?? shell[3]))) {
    return command;
  }
  return command.slice(shell[0].length).trim().replace(/^(['"])([\s\S]*)\1$/, '$2');
}

function displayPath(file, root) {
  if (!root || typeof file !== 'string' || !path.isAbsolute(file)) return file;
  const relative = path.relative(root, file);
  if (relative === '..' || relative.startsWith('..' + path.sep) || path.isAbsolute(relative)) return file;
  return relative || '.';
}

export function shortText(value) {
  if (typeof value !== 'string') return '';
  return value.replace(/[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g, ' ')
    .trim().slice(0, 160);
}

export function eventSummary(line, agent, root) {
  let event;
  try {
    event = JSON.parse(line);
  } catch {
    return null;
  }
  if (agent === 'codex' && (event?.type === 'item.started' || event?.type === 'item.completed')) {
    const item = event.item;
    if (item?.type === 'command_execution' && event.type === 'item.started') return shortText(commandText(item.command)) || null;
    if (item?.type === 'agent_message') return shortText(item.text) || null;
    if (item?.type === 'file_change' && Array.isArray(item.changes)) {
      const file = shortText(item.changes[0]?.path);
      return file ? 'Editing ' + file : null;
    }
  }
  if (agent === 'claude' && event?.type === 'assistant' && Array.isArray(event.message?.content)) {
    const tools = event.message.content.filter(block => block?.type === 'tool_use').map(block => {
      const name = shortText(block.name);
      const target = shortText(displayPath(block.input?.file_path, root) ?? block.input?.command ?? block.input?.pattern);
      return name && (name + (target ? ' ' + target : ''));
    }).filter(Boolean);
    return shortText(tools.join(', ')) || null;
  }
  return null;
}

export function elapsedTime(ms) {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(seconds / 60);
  return (minutes ? minutes + 'm' : '') + seconds % 60 + 's';
}

export function progressClock({ tty, now = Date.now, show, save }) {
  const started = now();
  let lastActivityAt = started;
  let lastActivity = '';
  let lastHeartbeat = -Infinity;
  let written = started;
  let pending = false;
  const persist = () => save({
    startedAt: new Date(started).toISOString(),
    lastActivity,
    lastActivityAt: new Date(lastActivityAt).toISOString(),
  });
  persist();
  return {
    activity(summary, checkpoint = false) {
      lastActivity = summary;
      lastActivityAt = now();
      pending = true;
      show(summary, checkpoint);
    },
    tick() {
      const time = now();
      if (pending && time - written >= 2000) {
        persist();
        written = time;
        pending = false;
      }
      if (time - lastActivityAt >= 20_000 && time - lastHeartbeat >= (tty ? 1000 : 30_000)) {
        lastHeartbeat = time;
        show(lastActivity, false, elapsedTime(time - started));
      }
    },
  };
}
