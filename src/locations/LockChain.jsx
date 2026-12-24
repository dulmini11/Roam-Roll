import './lockchain.css'

/** A chain with one red glass link that drops down the right side of a locked card when it's pointed at */
export default function LockChain() {
  return (
    <span className="lock-chain" aria-hidden="true">
      <img src="/ui/chain.webp" alt="" width="300" height="1894" decoding="async" />
    </span>
  )
}
