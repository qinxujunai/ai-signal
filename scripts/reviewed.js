// Replay today's sanitized source ZIP with owner-reviewed copy. No model credentials.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { beijingDate } from './clock.js';

export function verifiedInput(feed, envelope, day, today = beijingDate()) {
  if (today !== day || createHash('sha256').update(feed).digest('hex') !== envelope?.sha256)
    throw new Error('Expected the reviewed source snapshot for today');
  const data = JSON.parse(feed);
  if (beijingDate(new Date(data.generatedAt)) !== day || !data.config ||
      Object.keys(data.config).some(k => k !== 'language') || !envelope.content?.lead)
    throw new Error('Wrong date, unexpected feed configuration or missing review');
  return JSON.stringify(envelope.content);
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const { GITHUB_REPOSITORY, DAY, REVIEWED_JSON } = process.env;
  const envelope = JSON.parse(REVIEWED_JSON);
  if (!Number.isSafeInteger(envelope.artifact) || envelope.artifact < 1)
    throw new Error('Expected a source artifact ID');
  const input = execFileSync('gh', ['api', 'repos/' + GITHUB_REPOSITORY + '/actions/artifacts/' + envelope.artifact + '/zip'],
    {maxBuffer: 4 << 20, stdio: ['ignore', 'pipe', 'ignore']});
  const archive = join(homedir(), '.ai-signal', 'source.zip');
  await writeFile(archive, input);
  const feed = execFileSync('unzip', ['-p', archive, 'feed.json'], {maxBuffer: 6 << 20});
  const content = verifiedInput(feed, envelope, DAY);
  const dir = join(homedir(), '.ai-signal');
  await writeFile(join(dir, 'drafts', 'feed.json'), feed);
  await writeFile(join(dir, 'reviewed.json'), content);
}
