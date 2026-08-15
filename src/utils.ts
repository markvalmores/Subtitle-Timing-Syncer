import { SubtitleBlock } from './types';

// Helper to format ms to HH:MM:SS,mmm
export function msToTimeStr(ms: number): string {
  if (isNaN(ms) || ms < 0) ms = 0;
  const hours = Math.floor(ms / 3600000);
  const minutes = Math.floor((ms % 3600000) / 60000);
  const seconds = Math.floor((ms % 60000) / 1000);
  const milliseconds = Math.floor(ms % 1000);

  const pad = (num: number, size: number = 2) => {
    let s = num.toString();
    while (s.length < size) s = '0' + s;
    return s;
  };

  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)},${pad(milliseconds, 3)}`;
}

// Helper to convert HH:MM:SS,mmm or HH:MM:SS.mmm to ms
export function timeStrToMs(str: string): number {
  if (!str) return 0;
  const cleanStr = str.trim().replace('.', ',');
  const parts = cleanStr.split(':');
  if (parts.length < 3) return 0;

  const hours = parseInt(parts[0], 10) || 0;
  const minutes = parseInt(parts[1], 10) || 0;
  
  const secParts = parts[2].split(',');
  const seconds = parseInt(secParts[0], 10) || 0;
  const ms = parseInt(secParts[1], 10) || 0;

  return hours * 3600000 + minutes * 60000 + seconds * 1000 + ms;
}

// Parse raw SRT file content to SubtitleBlock[]
export function parseSRT(text: string): SubtitleBlock[] {
  const blocks: SubtitleBlock[] = [];
  const normalizedText = text.replace(/\r\n/g, '\n');
  const rawParts = normalizedText.split(/\n\s*\n/);

  let currentId = 1;

  for (const part of rawParts) {
    const lines = part.split('\n').map(l => l.trim()).filter(Boolean);
    if (lines.length < 2) continue;

    // Check if the first line is an index number, otherwise check if it contains a timestamp
    let indexLineIndex = -1;
    let timeLineIndex = -1;

    for (let i = 0; i < lines.length; i++) {
      if (lines[i].includes('-->')) {
        timeLineIndex = i;
        break;
      }
    }

    if (timeLineIndex === -1) continue;

    const timeLine = lines[timeLineIndex];
    const textLines = lines.slice(timeLineIndex + 1);
    const textStr = textLines.join('\n');

    const [startStr, endStr] = timeLine.split('-->').map(s => s.trim());
    if (!startStr || !endStr) continue;

    blocks.push({
      id: currentId++,
      start: timeStrToMs(startStr),
      end: timeStrToMs(endStr),
      text: textStr,
    });
  }

  return blocks;
}

// Format SubtitleBlock[] to raw SRT string
export function formatSRT(subtitles: SubtitleBlock[]): string {
  return subtitles
    .map((sub, idx) => {
      return `${idx + 1}\n${msToTimeStr(sub.start)} --> ${msToTimeStr(sub.end)}\n${sub.text}`;
    })
    .join('\n\n') + '\n';
}
