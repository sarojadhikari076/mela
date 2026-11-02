import { render, toPlainText } from 'react-email';

import type { RenderedEmail } from './render-welcome-email.js';
import { OrderNoticeEmail, type OrderNoticeEmailProps } from './templates/order-notice-email.js';

export async function renderOrderNoticeEmail(props: OrderNoticeEmailProps): Promise<RenderedEmail> {
  const html = await render(<OrderNoticeEmail {...props} />);

  return { subject: props.subject, html, text: toPlainText(html) };
}
