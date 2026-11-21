/** One message from a server-sent event stream: its name, and its data lines joined. */
export type ServerEvent = { event: string; data: string };

/**
 * Splits what has arrived of an event stream into whole messages and what is left of the next
 * (the WHATWG's event stream format): `event:` names one, `data:` lines are joined, and a line
 * starting with a colon, such as the API's ping, is a comment. A message without data is dropped.
 */
export function readServerEvents(buffer: string): { events: ServerEvent[]; rest: string } {
  const blocks = buffer.split(/\r?\n\r?\n/);
  const rest = blocks.pop() ?? '';
  const events = blocks.flatMap((block) => {
    let event = 'message';
    const data: string[] = [];

    for (const line of block.split(/\r?\n/)) {
      const colon = line.indexOf(':');
      const field = colon === -1 ? line : line.slice(0, colon);
      const value = colon === -1 ? '' : line.slice(colon + 1).replace(/^ /, '');

      if (field === 'event') {
        event = value;
      } else if (field === 'data') {
        data.push(value);
      }
    }

    return data.length === 0 ? [] : [{ event, data: data.join('\n') }];
  });

  return { events, rest };
}
