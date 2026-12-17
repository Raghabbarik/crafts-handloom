import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="max-w-md mx-auto px-4 py-16 text-center space-y-4">
      <h1 className="font-serif-display text-3xl font-bold text-[#9C3D24]">Page Not Found</h1>
      <p className="text-sm text-[#6F5E53]">
        The craft or page you are looking for could not be found.
      </p>
      <Link
        href="/"
        className="inline-block px-5 py-2.5 rounded-xl bg-[#9C3D24] text-white text-xs font-semibold"
      >
        Back to KalaSetu Home
      </Link>
    </div>
  );
}
