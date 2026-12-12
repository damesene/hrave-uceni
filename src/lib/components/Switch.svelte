<script lang="ts">
  /** An on/off setting: a slider, green when on. */
  interface Props {
    checked: boolean;
    onchange: (checked: boolean) => void;
    testid?: string;
    /** For screen readers: the setting's name (the row's label is not tied to it). */
    label?: string;
  }

  let { checked, onchange, testid, label }: Props = $props();
</script>

<label class="switch">
  <input
    type="checkbox"
    data-testid={testid}
    aria-label={label}
    {checked}
    onchange={() => onchange(!checked)}
  />
  <span class="slider"></span>
</label>

<style>
  /* A 44px tall target around the 28px track. */
  .switch {
    position: relative;
    display: inline-block;
    width: 56px;
    height: 44px;
    flex-shrink: 0;
    cursor: pointer;
  }

  .switch input {
    opacity: 0;
    width: 0;
    height: 0;
  }

  .slider {
    position: absolute;
    inset: 8px 2px;
    background: var(--border);
    border-radius: 28px;
    cursor: pointer;
    transition: background 0.2s;
  }

  .slider::before {
    content: '';
    position: absolute;
    width: 20px;
    height: 20px;
    left: 4px;
    top: 4px;
    background: white;
    border-radius: 50%;
    transition: transform 0.2s;
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.2);
  }

  .switch input:checked + .slider {
    background: var(--subject-accent);
  }
  .switch input:checked + .slider::before {
    transform: translateX(24px);
  }

  .switch input:focus-visible + .slider {
    outline: 3px solid var(--focus);
    outline-offset: 2px;
  }
</style>
