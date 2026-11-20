import { Button, Card } from 'heroui-native';
import { View } from 'react-native';

/** A placeholder until sign-in lands (doc 12's M1): proves the stack draws HeroUI Native. */
export function StartScreen() {
  return (
    <View className="flex-1 items-center justify-center bg-background p-4">
      <Card className="w-full">
        <Card.Body className="gap-1">
          <Card.Title>Mela Business</Card.Title>
          <Card.Description>Sign-in comes next.</Card.Description>
        </Card.Body>
        <Card.Footer>
          <Button>Continue</Button>
        </Card.Footer>
      </Card>
    </View>
  );
}
