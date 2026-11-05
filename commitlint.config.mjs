/**
 * Doc 11 requires Conventional Commits, and until now nothing checked it. All 96 commits before
 * this one already complied, so this records a habit rather than changing one.
 *
 * The defaults are kept, with one exception: `body-max-line-length` is off. Commit bodies here
 * explain why a change was made and sometimes quote a rule name, a measured figure or a path that
 * will not wrap under 100 characters, and a message is wrapped for a reader rather than a counter.
 */
export default {
  extends: ['@commitlint/config-conventional'],
  rules: {
    'body-max-line-length': [0],
    /**
     * Off because it cannot tell prose written in Sentence case, which it exists to catch, from a
     * subject that opens with a proper noun, which is normal here: HeroUI, Prisma, Stripe,
     * PostgreSQL and NestJS all start subjects. One of the 96 commits before this already tripped
     * it on "HeroUI components in place of native buttons", which was correctly written.
     */
    'subject-case': [0],
  },
};
