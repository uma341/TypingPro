export type Shortcut = { keys: string[]; label: string };

export function ShortcutBar({ items }: { items: Shortcut[] }) {
  return (
    <ul className="shortcut-bar" aria-label="Keyboard shortcuts">
      {items.map((item) => (
        <li key={item.label}>
          {item.keys.map((key) => (
            <kbd key={key}>{key}</kbd>
          ))}
          <span>{item.label}</span>
        </li>
      ))}
    </ul>
  );
}
