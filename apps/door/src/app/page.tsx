import { DoorApp } from '../components/door-app';

/** One page, so the whole app is cached at once and opens with no signal. */
export default function DoorPage() {
  return <DoorApp />;
}
