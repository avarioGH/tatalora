import React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export const metadata = {
  title: "Privacy Policy | Tatalora",
  description: "Kebijakan Privasi platform ERP & Omnichannel Tatalora (tatalora.com).",
};

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-background text-foreground py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto space-y-8">
        <div>
          <Link
            href="/login"
            className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground mb-6"
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Kembali
          </Link>
          <h1 className="text-3xl font-bold tracking-tight">Privacy Policy</h1>
          <p className="text-sm text-muted-foreground mt-2">
            Terakhir diperbarui: 5 Desember 2026 · Berlaku untuk layanan{" "}
            <span className="font-medium text-foreground">tatalora.com</span>
          </p>
        </div>

        <section className="space-y-3 text-sm leading-relaxed text-muted-foreground">
          <h2 className="text-lg font-semibold text-foreground">1. Informasi yang Kami Kumpulkan</h2>
          <p>
            Tatalora mengumpulkan informasi yang diperlukan untuk mengoperasikan layanan ERP, POS,
            inventori, akuntansi, dan omnichannel, termasuk:
          </p>
          <ul className="list-disc pl-5 space-y-1">
            <li>Data akun dan identitas pengguna (nama, email, peran, dan perusahaan/tenant).</li>
            <li>Data operasional bisnis (produk, stok gudang, transaksi penjualan, dan laporan keuangan).</li>
            <li>Data teknis dasar (alamat IP, log akses, dan informasi perangkat untuk keamanan sistem).</li>
          </ul>
        </section>

        <section className="space-y-3 text-sm leading-relaxed text-muted-foreground">
          <h2 className="text-lg font-semibold text-foreground">2. Penggunaan Informasi</h2>
          <p>Informasi yang dikumpulkan digunakan secara eksklusif untuk:</p>
          <ul className="list-disc pl-5 space-y-1">
            <li>Menyediakan, memelihara, dan mengamankan layanan Tatalora.</li>
            <li>Memproses transaksi, sinkronisasi stok, dan pencatatan akuntansi sesuai izin tenant.</li>
            <li>Mencegah akses tidak sah, penipuan, dan menjaga integritas audit log.</li>
          </ul>
        </section>

        <section className="space-y-3 text-sm leading-relaxed text-muted-foreground">
          <h2 className="text-lg font-semibold text-foreground">3. Isolasi Data & Keamanan</h2>
          <p>
            Setiap organisasi (tenant) di Tatalora dipisahkan secara ketat melalui kontrol akses
            berbasis peran dan isolasi `company_id`. Kami tidak menjual atau menyewakan data bisnis
            Anda kepada pihak ketiga.
          </p>
        </section>

        <section className="space-y-3 text-sm leading-relaxed text-muted-foreground">
          <h2 className="text-lg font-semibold text-foreground">4. Hak Pengguna</h2>
          <p>
            Anda berhak mengakses, memperbarui, atau meminta penghapusan data akun Anda sesuai
            ketentuan hukum yang berlaku dan kebijakan retensi data organisasi Anda.
          </p>
        </section>

        <section className="space-y-3 text-sm leading-relaxed text-muted-foreground">
          <h2 className="text-lg font-semibold text-foreground">5. Kontak</h2>
          <p>
            Jika Anda memiliki pertanyaan mengenai Kebijakan Privasi ini, silakan hubungi tim kami
            melalui{" "}
            <a href="mailto:support@tatalora.com" className="text-primary underline">
              support@tatalora.com
            </a>
            .
          </p>
        </section>
      </div>
    </div>
  );
}
