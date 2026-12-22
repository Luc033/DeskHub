import * as Select from '@radix-ui/react-select';
import { ChevronDown, Check } from 'lucide-react';
export function Choice({ label, options, value, on, container, ...props }) {
  return (
    <label>
      {label}
      <Select.Root value={Object.hasOwn(options, value) ? String(value) : ''} onValueChange={on}>
        <Select.Trigger className="dh-choice" aria-label={label} {...props}>
          <Select.Value placeholder="Escolher…" />
          <Select.Icon>
            <ChevronDown size={15} />
          </Select.Icon>
        </Select.Trigger>
        <Select.Portal container={container}>
          <Select.Content
            position="popper"
            sideOffset={4}
            collisionPadding={10}
            className="dh-choice-list"
          >
            <Select.Viewport>
              {Object.entries(options)
                .filter(([key]) => key)
                .map(([key, text]) => (
                  <Select.Item key={key} value={key} data-choice={key} className="dh-option">
                    <Select.ItemText>{text}</Select.ItemText>
                    <Select.ItemIndicator>
                      <Check size={15} />
                    </Select.ItemIndicator>
                  </Select.Item>
                ))}
            </Select.Viewport>
          </Select.Content>
        </Select.Portal>
      </Select.Root>
    </label>
  );
}
