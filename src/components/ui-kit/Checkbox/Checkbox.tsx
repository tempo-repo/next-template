'use client';

import clsx from 'clsx';
import { Check } from 'lucide-react';
import type { ReactNode } from 'react';

import type { CheckboxProps } from './Checkbox.props';

/**
 * Generic Checkbox component.
 *
 * The state of it is controlled by outside, not inside component, so pass state as prop and modify it with 'onCheckedChange' func.
 * 
 * @example
 * export function TestComponent(): ReactNode {
   const [value, setValue] = useState(false);
 
   return (
     <>
       <Checkbox
         checked={value}
         onCheckedChange={v => setValue(v)}
       >
         Check me
       </Checkbox>
     </>
   );
 }
 */
export function Checkbox({
  className,
  children,
  checked,
  onCheckedChange,
  onClick,
  ...props
}: CheckboxProps): ReactNode {
  return (
    <div
      className={clsx(
        'cursor-pointer select-none',
        'flex items-center justify-center gap-[0.375rem]',
        className,
      )}
      onClick={e => {
        // Toggle state first
        onCheckedChange?.(!(checked ?? false));

        // Call optional callback then
        onClick?.(e);
      }}
      {...props}
    >
      <Indicator checked={checked ?? false} />
      {children}
    </div>
  );
}

function Indicator({
  checked,
}: Required<Pick<CheckboxProps, 'checked'>>): ReactNode {
  return (
    <div
      className={clsx(
        'bg-field-bg size-[1.125rem]',
        'flex items-center justify-center',
        'transition-colors',
        'text-[transparent]',
        'rounded-[.25rem]',
        {
          [`bg-primary-font`]: checked,
          [`text-field-bg`]: checked,
        },
      )}
    >
      <div>
        <Check
          color='currentColor'
          size={'0.875rem'}
          strokeWidth={4}
        />
      </div>
    </div>
  );
}
