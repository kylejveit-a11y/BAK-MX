// BAK MX's own social pages, shown in the website footer, the web menu and the app's Data and legal page.
// A page with no address yet is simply not shown, so nothing here can link to a page that does not exist.
export type SocialLink={label:string;url:string;detail:string};
const ALL:SocialLink[]=[
 {label:'Instagram',url:'https://www.instagram.com/mx.bak/',detail:'@mx.bak'},
 {label:'Facebook',url:'',detail:'BAK MX'},
];
export const SOCIAL_LINKS:SocialLink[]=ALL.filter(s=>/^https:\/\//.test(s.url));
