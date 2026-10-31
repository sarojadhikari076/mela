import {
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardRoot,
  CardTitle,
  Paragraph,
} from '@heroui/react';
import type { Metadata } from 'next';

import { SignInForm } from '../../../components/sign-in-form';
import { TextLink } from '../../../components/text-link';

export const metadata: Metadata = { title: 'Sign in · TicketPulse' };

export default function SignInPage() {
  return (
    <CardRoot>
      <CardHeader>
        <CardTitle>Sign in to TicketPulse</CardTitle>
        <CardDescription>Manage your events and ticket sales.</CardDescription>
      </CardHeader>
      <CardContent>
        <SignInForm />
      </CardContent>
      <CardFooter>
        <Paragraph size="sm">
          New to TicketPulse? <TextLink href="/sign-up">Create an account</TextLink>
        </Paragraph>
      </CardFooter>
    </CardRoot>
  );
}
