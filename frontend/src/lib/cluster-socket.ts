"use client";

import { useEffect, useRef } from "react";
import { io } from "socket.io-client";
import { SOCKET_URL, getToken } from "./api";

/** Memanggil onChange (di-debounce) saat backend mendeteksi atau mengubah klaster. */
export function useClusterSocket(onChange: () => void, onUnauthorized: () => void) {
  const change = useRef(onChange);
  const unauth = useRef(onUnauthorized);
  useEffect(() => {
    change.current = onChange;
    unauth.current = onUnauthorized;
  });

  useEffect(() => {
    const token = getToken();
    if (!token) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(() => change.current(), 400);
    };
    const socket = io(SOCKET_URL, { auth: { token }, reconnectionDelayMax: 10_000 });
    socket.on("report:new", refresh);
    socket.on("cluster:detected", refresh);
    socket.on("cluster:updated", refresh);
    socket.on("connect", refresh); // mengejar ketertinggalan setelah putus-sambung
    socket.on("connect_error", (err) => {
      if (/UNAUTHORIZED|FORBIDDEN/.test(err.message)) {
        socket.close();
        unauth.current();
      }
    });
    return () => {
      clearTimeout(timer);
      socket.close();
    };
  }, []);
}