import type {NextConfig} from 'next';

const config:NextConfig={
  outputFileTracingIncludes:{
    '/api/document-seal':['./private/corporate-seal.enc'],
  },
};

export default config;
