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

import { SignUpForm } from '../../../components/sign-up-form';
import { TextLink } from '../../../components/text-link';

export const metadata: Metadata = { title: 'Create your account · TicketPulse' };

export default function SignUpPage() {
  return (
    <CardRoot>
      <CardHeader>
        <CardTitle>Create your account</CardTitle>
        <CardDescription>Set up events and start selling tickets.</CardDescription>
      </CardHeader>
      <CardContent>
        <SignUpForm />
      </CardContent>
      <CardFooter>
        <Paragraph size="sm">
          Already have an account? <TextLink href="/sign-in">Sign in</TextLink>
        </Paragraph>
      </CardFooter>
    </CardRoot>
  );
}
