"use client";

import { useEffect, useRef, useState } from "react";
import { FiSearch } from "react-icons/fi";

interface SearchInputProps {
  value?: string;
  onChange?: (query: string) => void;
  onSearch?: (query: string) => void;
  placeholder?: string;
  debounceMs?: number;
  className?: string;
  initialValue?: string;
}

export default function SearchInput({
  value,
  onChange,
  onSearch,
  placeholder = "Search...",
  debounceMs = 350,
  className = "",
  initialValue = "",
}: SearchInputProps) {
  const [query, setQuery] = useState(value ?? initialValue);
  const first = useRef(true);
  const cbRef = useRef(onChange ?? onSearch);
  const lastSyncedValueRef = useRef(value);

  useEffect(() => {
    cbRef.current = onChange ?? onSearch;
  }, [onChange, onSearch]);

  useEffect(() => {
    if (value !== undefined && value !== lastSyncedValueRef.current) {
      lastSyncedValueRef.current = value;
      const syncTimer = setTimeout(() => {
        setQuery(value);
      }, 0);
      return () => clearTimeout(syncTimer);
    }
  }, [value]);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const timer = setTimeout(() => {
      cbRef.current?.(query.trim());
    }, debounceMs);

    return () => clearTimeout(timer);
  }, [query, debounceMs]);

  return (
    <div className="relative">
      <FiSearch className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        autoComplete="off"
        type="search"
        placeholder={placeholder}
        className={`h-10 w-full rounded-xl border border-transparent bg-muted ps-9 pe-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-main-color focus:outline-none ${className}`}
      />
    </div>
  );
}
