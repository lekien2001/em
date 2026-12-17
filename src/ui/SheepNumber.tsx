export function SheepNumber({count}: {count:number}) {
  return <>
    <svg width="23" height="20" viewBox="0 0 28 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M7 17v4m9-4v4M5 16a4 4 0 0 1-2-7 4 4 0 0 1 5-5 4 4 0 0 1 7 0 4 4 0 0 1 5 3M5 16q2 3 6 1 4 2 7-1"/>
      <path d="M15 10q0-4 5-4t5 4v2q-1 5-5 5t-5-5zM15 9l-3 1m13-1 2 1m-9 1v.4m4-.4v.4"/>
    </svg>
    <span key={count}>{count.toString().padStart(2, "0")}</span>
  </>;
}
