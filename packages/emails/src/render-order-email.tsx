import { render, toPlainText } from 'react-email';

import type { RenderedEmail } from './render-welcome-email.js';
import { OrderEmail, type OrderEmailProps } from './templates/order-email.js';

export async function renderOrderEmail(props: OrderEmailProps): Promise<RenderedEmail> {
  const html = await render(<OrderEmail {...props} />);

  return {
    subject: `Your tickets for ${props.eventName}`,
    html,
    text: toPlainText(html),
  };
}
