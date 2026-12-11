<script lang="ts">
  import { wagonWord } from '#lib/games/math/train.js';

  interface Props {
    /** The thief, who tells the story. */
    thief: string;
    /** The incident sentence, wagons filled in. */
    line: string;
    total: number;
  }
  let { thief, line, total }: Props = $props();
</script>

<div class="bubble-wrap">
  <div class="bubble-icon">{thief}</div>
  <div class="bubble">
    <div class="line">{line}</div>
    <div class="question">
      Vlak měl <strong>{total}</strong>
      {wagonWord(total)}. Kolik mu jich zbývá?
    </div>
  </div>
</div>

<style>
  .bubble-wrap {
    width: 100%;
    display: flex;
    align-items: flex-start;
    gap: 10px;
  }

  .bubble-icon {
    font-size: 2.4rem;
    line-height: 1;
    flex-shrink: 0;
    margin-top: 4px;
    filter: drop-shadow(0 2px 3px rgba(0, 0, 0, 0.25));
  }

  .bubble {
    flex: 1;
    background: var(--card);
    border: 2px solid var(--border);
    border-radius: 14px;
    padding: 12px 16px;
    position: relative;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
  }

  .bubble::before {
    content: '';
    position: absolute;
    left: -10px;
    top: 16px;
    width: 0;
    height: 0;
    border-top: 8px solid transparent;
    border-bottom: 8px solid transparent;
    border-right: 10px solid var(--border);
  }
  .bubble::after {
    content: '';
    position: absolute;
    left: -7px;
    top: 16px;
    width: 0;
    height: 0;
    border-top: 8px solid transparent;
    border-bottom: 8px solid transparent;
    border-right: 10px solid var(--card);
  }

  .line {
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.05rem;
    font-weight: 700;
    color: var(--text);
    line-height: 1.3;
  }

  .question {
    margin-top: 4px;
    font-size: 0.95rem;
    color: var(--text-light);
    font-weight: 600;
  }
  .question strong {
    color: var(--text);
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.1rem;
  }

  @media (max-width: 500px) {
    .bubble {
      padding: 10px 12px;
    }
    .line {
      font-size: 0.95rem;
    }
    .question {
      font-size: 0.85rem;
    }
  }
</style>
