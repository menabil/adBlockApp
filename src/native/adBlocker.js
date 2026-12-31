import { NativeModules } from 'react-native';

const nativeModule = NativeModules.AdBlockerModule;

export const isAvailable = () => Boolean(nativeModule);

const requireModule = () => {
  if (!nativeModule) {
    throw new Error('AdBlockerModule native module is unavailable');
  }
  return nativeModule;
};

/**
 * Requests Android VPN consent. Resolves true when granted, false when denied.
 * @returns {Promise<boolean>}
 */
export const requestVpnPermission = () => {
  if (!nativeModule) {
    return Promise.resolve(false);
  }
  return nativeModule.requestVpnPermission();
};

/**
 * Starts the local VPN foreground service.
 * @returns {Promise<boolean>}
 */
export const startVpn = () => requireModule().startVpn();

/**
 * Stops the local VPN foreground service.
 * @returns {Promise<boolean>}
 */
export const stopVpn = () => requireModule().stopVpn();

/**
 * Returns the current VPN state and blocked DNS query count.
 * @returns {Promise<{isRunning: boolean, blockedCount: number}>}
 */
export const getStatus = () => {
  if (!nativeModule) {
    return Promise.resolve({ isRunning: false, blockedCount: 0 });
  }
  return nativeModule.getStatus();
};

/**
 * Returns persisted custom block and allow lists.
 * @returns {Promise<{blocked: string[], allowed: string[]}>}
 */
export const getCustomLists = () => {
  if (!nativeModule) {
    return Promise.resolve({ blocked: [], allowed: [] });
  }
  return nativeModule.getCustomLists();
};

/**
 * Replaces custom block/allow lists. Allowed entries override blocked entries.
 * @param {string[]} blocked
 * @param {string[]} allowed
 * @returns {Promise<boolean>}
 */
export const updateCustomLists = (blocked = [], allowed = []) =>
  requireModule().updateCustomLists(blocked, allowed);

export default {
  isAvailable,
  requestVpnPermission,
  startVpn,
  stopVpn,
  getStatus,
  getCustomLists,
  updateCustomLists,
};
