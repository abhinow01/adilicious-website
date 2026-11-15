import 'server-only';
import { mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/**
 * Development transport: sends nothing. Writes each email's HTML and text to a temp folder
 * so you can open them in a browser, and prints where they are.
 *
 * ENQUIRY_SIMULATE_FAILURE=internal | visitor | log   simulates a provider failure (testing).
 */
export function consoleTransport() {
  return {
    name: 'console',
    configured: true,
    reason: null,

    async deliver({ reference, internal, visitor, log }) {
      const fail = process.env.ENQUIRY_SIMULATE_FAILURE;
      const dir = join(tmpdir(), 'adilicious-enquiries', reference);
      await mkdir(dir, { recursive: true });

      if (fail === 'internal') return { internal: 'failed', visitor: 'skipped', log: 'disabled', error: 'simulated' };
      await writeFile(join(dir, 'internal.html'), internal.html);
      await writeFile(join(dir, 'internal.txt'), `Subject: ${internal.subject}\nReply-To: ${internal.replyTo}\n\n${internal.text}`);

      let visitorStatus = 'skipped';
      if (visitor) {
        if (fail === 'visitor') visitorStatus = 'failed';
        else {
          await writeFile(join(dir, 'visitor.html'), visitor.html);
          await writeFile(join(dir, 'visitor.txt'), `To: ${visitor.to}\nSubject: ${visitor.subject}\n\n${visitor.text}`);
          visitorStatus = 'accepted';
        }
      }

      const logStatus = fail === 'log' ? 'failed' : 'ok';
      if (logStatus === 'ok') await writeFile(join(dir, 'log.json'), JSON.stringify(log, null, 2));

      console.info(`[enquiry] console transport: ${reference} written to ${dir}`);
      return { internal: 'accepted', visitor: visitorStatus, log: logStatus };
    },
  };
}