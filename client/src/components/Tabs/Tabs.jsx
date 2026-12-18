import styles from './Tabs.module.css';

// A row of tabs with the selected panel under it (a scrolling row on phones).
// tabs: [{ id, label }]. selected: the id of the open tab. children: that tab's content.
// Left and Right arrow keys move between tabs. The selected tab is bold and underlined,
// so it does not rely on colour.
export default function Tabs({ tabs, selected, onSelect, children }) {
  function handleKeyDown(event, index) {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const next = tabs[(index + step + tabs.length) % tabs.length];
    onSelect(next.id);
    document.getElementById(`tab-${next.id}`)?.focus();
  }

  return (
    <div className={styles.tabs}>
      <div className={styles.list} role="tablist">
        {tabs.map((tab, index) => (
          <button
            key={tab.id}
            id={`tab-${tab.id}`}
            type="button"
            role="tab"
            aria-selected={selected === tab.id}
            aria-controls={`panel-${tab.id}`}
            tabIndex={selected === tab.id ? 0 : -1}
            className={selected === tab.id ? `${styles.tab} ${styles.selected}` : styles.tab}
            onClick={() => onSelect(tab.id)}
            onKeyDown={(event) => handleKeyDown(event, index)}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <div
        id={`panel-${selected}`}
        role="tabpanel"
        aria-labelledby={`tab-${selected}`}
        className={styles.panel}
      >
        {children}
      </div>
    </div>
  );
}
