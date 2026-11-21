import { Button, Card } from 'heroui-native';

export type WayInCardProps = {
  title: string;
  body: string;
  action: string;
  onOpen: () => void;
};

/** A way from home into work the account's role does: the door (1005), or the box office (M4). */
export function WayInCard({ title, body, action, onOpen }: WayInCardProps) {
  return (
    <Card>
      <Card.Body className="gap-3">
        <Card.Title>{title}</Card.Title>
        <Card.Description>{body}</Card.Description>
        <Button className="self-start" onPress={onOpen} size="sm">
          {action}
        </Button>
      </Card.Body>
    </Card>
  );
}
