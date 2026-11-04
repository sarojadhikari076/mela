/** "Ada" from "Ada Byron", for a greeting. Someone with no name is "there", as in "Hi there". */
export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] || 'there';
}
