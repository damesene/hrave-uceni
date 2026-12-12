// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
  namespace App {
    // interface Error {}
    // interface Locals {}
    interface PageData {
      /** Where the header's back button leads; set by subject layouts, overridden below. */
      back?: import('$app/types').ResolvedPathname;
      /** Header line under the subject title (category, section); empty hides it. */
      subtitle?: string;
      /** The section's own icon, drawn before the subtitle (a game's icon from the icon set). */
      subtitleIcon?: import('#lib/icons/icons.js').IconId;
      /** A game is played here (its results included): the plain sky, without the subject motif. */
      play?: boolean;
      /** The words the subject's motif is written from (English: every word of the grade). */
      motifWords?: readonly string[];
    }
    // interface PageState {}
    // interface Platform {}
  }
}

export {};
