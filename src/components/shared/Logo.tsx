import { Link } from "react-router-dom";

// One place for the brand. To use a new logo, replace public/assets/images/LOGO2.jpg
// (same file name) and it changes in the sidebar, top bar and the sign-in/sign-up pages.
const Logo = ({ className = "" }: { className?: string }) => (
  <Link to="/" className={`flex gap-3 items-center ${className}`}>
    <img src="/assets/images/LOGO2.jpg" alt="NewTree logo" className="h-12 w-12 rounded-full" />
    <span className="text-3xl font-bold text-green-900">NewTree</span>
  </Link>
);

export default Logo;
