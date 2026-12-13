// Maps button variants to the approved V2.1 classes: primary = .btn, ghost = .btn.g (outline),
// subtle = .btn.s, danger = .btn.bad; large = .btn.l (landing), block = .btn.block.
export type ButtonVariant = 'primary' | 'ghost' | 'subtle' | 'danger';
const VARIANT: Record<ButtonVariant, string> = { primary: '', ghost: ' g', subtle: ' s', danger: ' bad' };

export function btnClass(variant: ButtonVariant = 'primary', opts: { block?: boolean; large?: boolean; className?: string } = {}): string {
  return 'btn' + VARIANT[variant] + (opts.large ? ' l' : '') + (opts.block ? ' block' : '') + (opts.className ? ' ' + opts.className : '');
}
