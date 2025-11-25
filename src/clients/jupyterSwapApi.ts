import axios from 'axios';
import * as config from 'config';

const client = axios.create({
  baseURL: config.get<string>('jupyter.apiUrl'),
  timeout: 5000,
});

export default client;
