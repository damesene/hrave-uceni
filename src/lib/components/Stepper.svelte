<script lang="ts">
  interface Props {
    value: number;
    min: number;
    max: number;
    onchange: (v: number) => void;
    /** Test hook: data-testid of the stepper; buttons and input get -dec, -inc, -value. */
    testid?: string;
  }

  let { value, min, max, onchange, testid }: Props = $props();
</script>

<div class="stepper" data-testid={testid}>
  <button
    data-testid={testid && `${testid}-dec`}
    onclick={() => onchange(Math.max(min, value - 1))}
  >
    −
  </button>
  <input
    class="stepper-input"
    data-testid={testid && `${testid}-value`}
    type="number"
    {min}
    {max}
    {value}
    onblur={(e) => {
      const n = parseInt((e.target as HTMLInputElement).value, 10);
      const v = isNaN(n) ? value : Math.max(min, Math.min(max, n));
      onchange(v);
      (e.target as HTMLInputElement).value = String(v);
    }}
  />
  <button
    data-testid={testid && `${testid}-inc`}
    onclick={() => onchange(Math.min(max, value + 1))}
  >
    +
  </button>
</div>

<style>
  .stepper {
    display: flex;
    align-items: center;
    border: 2px solid var(--border);
    border-radius: 10px;
    overflow: hidden;
    flex-shrink: 0;
  }

  .stepper button {
    width: 36px;
    height: 36px;
    border: none;
    background: none;
    cursor: pointer;
    font-size: 1.2rem;
    color: var(--text);
    transition: background 0.15s;
    font-family: inherit;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .stepper button:hover {
    background: rgba(128, 128, 128, 0.12);
  }

  .stepper-input {
    width: 52px;
    text-align: center;
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.1rem;
    font-weight: 700;
    color: var(--text);
    background: none;
    border: none;
    border-left: 1px solid var(--border);
    border-right: 1px solid var(--border);
    outline: none;
    padding: 4px 0;
  }

  .stepper-input::-webkit-outer-spin-button,
  .stepper-input::-webkit-inner-spin-button {
    -webkit-appearance: none;
  }

  .stepper-input[type='number'] {
    -moz-appearance: textfield;
    appearance: textfield;
  }
</style>
