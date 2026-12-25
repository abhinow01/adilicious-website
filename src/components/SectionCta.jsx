'use client';

import { scrollToSection } from '@/lib/scroll';

/**
 * A call to action that takes the visitor to another section: "#work" (our work) or "#hello"
 * (connect with us; lands on the postcard).
 *
 * Variants: 'solid' (cream pill, for dark sections), 'ghost' (outlined, for dark sections),
 * 'ink' (dark pill, for cream sections).
 */
export default function SectionCta({ to, variant = 'solid', className = '', children, ...rest }) {
  const onClick = (e) => {
    if (scrollToSection(to)) e.preventDefault();
  };
  return (
    <a href={to} onClick={onClick} className={`section-cta section-cta--${variant} ${className}`} data-steam="soft" {...rest}>
      {children}
    </a>
  );
}
