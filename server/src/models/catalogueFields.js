// Shared optional fields. Existing catalogue records continue to use generated metadata.
export const searchFields = {
  title: { type:String, trim:true, maxlength:100 },
  description: { type:String, trim:true, maxlength:180 },
  noindex: { type:Boolean, default:false }
};

// Exclude only the known demo entry from public counts and pagination. Editing
// or archiving that record in Admin requires no database migration.
export function storefrontFilter() {
  return { $nor:[{ slug:'circular-blade', description:'sdfasf' }] };
}
