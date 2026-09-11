import { Link } from 'react-router-dom';
import { ArrowRight } from './Icons';

export function Button({ to, href, children, variant = 'primary', className = '', icon = true, type = 'button', onClick, ...props }) {
  const classes = `btn btn-${variant} ${className}`.trim();
  const content = <>{children}{icon && <ArrowRight className="btn-icon" />}</>;
  if (to) return <Link to={to} className={classes} {...props}>{content}</Link>;
  if (href) return <a href={href} className={classes} {...props}>{content}</a>;
  return <button type={type} onClick={onClick} className={classes} {...props}>{content}</button>;
}
