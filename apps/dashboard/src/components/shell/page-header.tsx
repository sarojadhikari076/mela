import { Heading, Paragraph } from '@heroui/react';

export function PageHeader({ title, description }: { title: string; description?: string }) {
  return (
    <div className="flex flex-col gap-1">
      <Heading level={1} className="text-2xl">
        {title}
      </Heading>
      {description && <Paragraph className="text-muted">{description}</Paragraph>}
    </div>
  );
}
