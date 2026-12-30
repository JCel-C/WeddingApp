import { initials } from '@repo/core'
import { Corner, Wreath } from './flora'

/**
 * What is drawn on a door. Both doors get the same drawing, twice as wide as a
 * door, and each shows its own half: see .door-art in globals.css.
 */
export function DoorArt({ coupleNames }: { coupleNames: string }) {
  return (
    <div className="door-art">
      {['left-[5%] right-[53%]', 'left-[53%] right-[5%]'].map((side, index) => (
        <div key={side}>
          <div className={`door-panel top-[4%] h-[56%] ${side} ${index ? 'rounded-tr-[45vw]' : 'rounded-tl-[45vw]'}`} />
          <div className={`door-panel top-[63%] bottom-[4%] ${side}`} />
        </div>
      ))}
      <div className="absolute inset-x-0 top-[41%] mx-auto flex size-[min(78vw,46svh)] -translate-y-1/2 items-center justify-center">
        <div className="absolute inset-[15%] rounded-full bg-surface shadow-[0_6px_24px_rgb(0_0_0/0.25)]" />
        <div className="absolute inset-[18%] rounded-full border border-accent" />
        <Wreath className="absolute inset-0 size-full" />
        <p className="relative flex flex-col items-center gap-1 text-primary-text">
          <span className="text-sm">You’re invited</span>
          <span className="text-[min(11vw,6.4svh)] leading-tight whitespace-nowrap">{initials(coupleNames)}</span>
        </p>
      </div>
      <Corner className="absolute bottom-0 left-0 w-[min(44vw,34svh)]" />
      <Corner className="absolute right-0 bottom-0 w-[min(44vw,34svh)] -scale-x-100" />
    </div>
  )
}
