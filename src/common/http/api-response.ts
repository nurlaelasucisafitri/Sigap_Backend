/**
 * Pembungkus (envelope) hasil controller agar dapat menentukan `message` dan
 * properti tambahan di level atas response.
 *
 * Mengapa ada properti tambahan (`extra`)? Aplikasi mobile Flutter SIGAP membaca beberapa
 * field langsung di level atas JSON (misalnya `token`, `user`, `national_numbers`, `guidance`).
 * Dengan `extra`, response tetap memakai format standar dosen
 * `{ success, message, statusCode, data }` DAN tetap kompatibel dengan aplikasi mobile.
 *
 * Controller yang mengembalikan nilai biasa (bukan ApiResponse) tetap dibungkus otomatis
 * oleh TransformResponseInterceptor ke dalam properti `data`.
 */
export interface ApiResponseOptions {
  /** Pesan sukses khusus; jika kosong dipakai pesan bawaan berdasarkan HTTP method */
  message?: string;
  /** Properti tambahan yang digabung ke level atas response (tidak boleh menimpa success/message/statusCode/data) */
  extra?: Record<string, unknown>;
}

export class ApiResponse<T = unknown> {
  constructor(
    public readonly data: T,
    public readonly options: ApiResponseOptions = {},
  ) {}
}
