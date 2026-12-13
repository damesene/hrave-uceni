// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
  namespace App {
    // interface Error {}
    // interface Locals {}
    interface PageData {
      /**
       * Where the header's back button leads; set by subject layouts and pages
       * outside subjects, overridden below; null: no back link (the picker before a grade).
       */
      back?: import('$app/types').ResolvedPathname | null;
      /** A page outside subjects: its title in the header ("Můj pokrok", "Hnízdo"). */
      title?: string;
      /** That page's emoji before the title, in a disc. */
      titleEmoji?: string;
      /** The account's acorns as a chip in the header (nest, garden, feeder, watering). */
      balance?: boolean;
      /** The page lays out its own width and padding (nest, garden, feeder: a scene beside the shop). */
      wide?: boolean;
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
