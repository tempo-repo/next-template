'use client';

import clsx from 'clsx';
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
      className={clsx('cursor-pointer select-none', className)}
      onClick={e => {
        // Toggle state first
        onCheckedChange?.(!(checked ?? false));

        // Call optional callback then
        onClick?.(e);
      }}
      {...props}
    >
      {checked ? '+' : '-'} {children}
    </div>
  );
}
