import {crud} from '../../shared/tools.mjs';
export function register(server,api){crud(server,api,'resources_library','resources',d=>['video','activity','note','theorem','simulation','model','book-chapter'].includes(d.type),{data:{},tags:[],language:'en'});}
