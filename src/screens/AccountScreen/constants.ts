/**
 * Only Apple issues addresses in this domain: Hide My Email's relay. The test is the address, not an
 * Apple identity on the session, because the same account opened on Android or the web — signed in
 * with the email code — must show the sentence too (task 26, request 4).
 */
export const RELAY_DOMAIN = '@privaterelay.appleid.com';
