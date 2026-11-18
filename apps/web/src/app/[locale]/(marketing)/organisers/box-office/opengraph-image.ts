import { shareCard } from '../../../../../components/marketing/share-card';

const card = shareCard('boxOffice');

export const { alt, size, contentType, generateStaticParams } = card;
export default card.Image;
