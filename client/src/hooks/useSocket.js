import { useEffect, useRef } from 'react';
import { io } from 'socket.io-client';
import useGreenhouseStore from '../context/greenhouseStore';

let socketInstance = null;

export function useSocket() {
  const activeId          = useGreenhouseStore(s => s.activeId);
  const updateLiveSensors = useGreenhouseStore(s => s.updateLiveSensors);
  const addLiveAlert      = useGreenhouseStore(s => s.addLiveAlert);
  const applyDeviceUpdate = useGreenhouseStore(s => s.applyDeviceUpdate);
  const prevRoom = useRef(null);

  useEffect(() => {
    if (!socketInstance) {
      socketInstance = io('http://localhost:5001', {
        transports: ['websocket'],
        withCredentials: true,
      });
    }

    const socket = socketInstance;

    const onConnect = () => {
      console.log('Socket connected to :5001');
      if (activeId) socket.emit('join:greenhouse', activeId);
    };

    const onSensorUpdate   = (data) => updateLiveSensors(data);
    const onAlertNew       = (alert) => addLiveAlert(alert);
    const onDeviceUpdate   = (update) => applyDeviceUpdate(update);
    const onDisconnect     = () => console.log('Socket disconnected');

    socket.on('connect',       onConnect);
    socket.on('sensor:update', onSensorUpdate);
    socket.on('alert:new',     onAlertNew);
    socket.on('device:update', onDeviceUpdate);
    socket.on('disconnect',    onDisconnect);

    if (activeId && prevRoom.current !== activeId) {
      if (prevRoom.current) socket.emit('leave:greenhouse', prevRoom.current);
      socket.emit('join:greenhouse', activeId);
      prevRoom.current = activeId;
    }

    return () => {
      socket.off('connect',       onConnect);
      socket.off('sensor:update', onSensorUpdate);
      socket.off('alert:new',     onAlertNew);
      socket.off('device:update', onDeviceUpdate);
      socket.off('disconnect',    onDisconnect);
    };
  }, [activeId, updateLiveSensors, addLiveAlert, applyDeviceUpdate]);

  return socketInstance;
}
