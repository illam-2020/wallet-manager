const PBKDF2_ITERATIONS = 100_000;
const KEY_LENGTH = 256;
const ALGORITHM = 'AES-GCM';
const IV_LENGTH = 12;
const SALT_LENGTH = 16;

export interface EncryptedData {
  salt: number[];
  iv: number[];
  data: number[];
}

/**
 * Derive encryption key from PIN using PBKDF2
 */
async function deriveKey(pin: string, salt: Uint8Array): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(pin),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as unknown as BufferSource,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256'
    },
    keyMaterial,
    { name: ALGORITHM, length: KEY_LENGTH },
    false,
    ['encrypt', 'decrypt']
  );
}

/**
 * Encrypt a string with PIN
 */
export async function encryptWithPin(plaintext: string, pin: string): Promise<string> {
  if (!plaintext) return '';
  
  const salt = crypto.getRandomValues(new Uint8Array(SALT_LENGTH));
  const iv = crypto.getRandomValues(new Uint8Array(IV_LENGTH));
  const key = await deriveKey(pin, salt);
  
  const encoder = new TextEncoder();
  const encoded = encoder.encode(plaintext);
  
  const ciphertext = await crypto.subtle.encrypt(
    { name: ALGORITHM, iv: iv as unknown as BufferSource },
    key,
    encoded
  );
  
  const encrypted: EncryptedData = {
    salt: Array.from(salt),
    iv: Array.from(iv),
    data: Array.from(new Uint8Array(ciphertext))
  };
  
  return btoa(JSON.stringify(encrypted));
}

/**
 * Decrypt a string with PIN
 */
export async function decryptWithPin(encryptedB64: string, pin: string): Promise<string> {
  if (!encryptedB64) return '';
  
  try {
    const encrypted: EncryptedData = JSON.parse(atob(encryptedB64));
    const salt = new Uint8Array(encrypted.salt);
    const iv = new Uint8Array(encrypted.iv);
    const data = new Uint8Array(encrypted.data);
    
    const key = await deriveKey(pin, salt);
    
    const decrypted = await crypto.subtle.decrypt(
      { name: ALGORITHM, iv: iv as unknown as BufferSource },
      key,
      data
    );
    
    const decoder = new TextDecoder();
    return decoder.decode(decrypted);
  } catch (error) {
    console.error('Decryption failed:', error);
    throw new Error('Invalid PIN or corrupted data');
  }
}

/**
 * Derive the raw PBKDF2 bits so the same PIN always produces the same key.
 * (Used for PIN verification hashes.)
 */
async function deriveRawBits(pin: string, salt: Uint8Array): Promise<Uint8Array> {
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(pin),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: salt as unknown as BufferSource, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    keyMaterial,
    KEY_LENGTH
  );
  return new Uint8Array(bits);
}

/**
 * Generate a random PIN hash for verification (without storing actual PIN)
 */
export async function hashPin(pin: string): Promise<{ hash: string; salt: string }> {
  const salt = crypto.getRandomValues(new Uint8Array(SALT_LENGTH));
  const raw = await deriveRawBits(pin, salt);
  return {
    hash: btoa(String.fromCharCode(...raw)),
    salt: btoa(String.fromCharCode(...salt))
  };
}

/**
 * Verify PIN against stored hash
 */
export async function verifyPin(pin: string, storedHash: string, storedSalt: string): Promise<boolean> {
  try {
    const salt = new Uint8Array(atob(storedSalt).split('').map(c => c.charCodeAt(0)));
    const raw = await deriveRawBits(pin, salt);
    return btoa(String.fromCharCode(...raw)) === storedHash;
  } catch {
    return false;
  }
}

/**
 * Generate a secure random string
 */
export function generateRandomString(length: number = 32): string {
  const array = new Uint8Array(length);
  crypto.getRandomValues(array);
  return btoa(String.fromCharCode(...array)).slice(0, length);
}