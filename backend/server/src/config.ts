import * as fs from 'fs';
import * as path from 'path';

import { Logger } from '@nestjs/common';
import * as dotenv from 'dotenv';
import yaml from 'js-yaml';

dotenv.config({ path: path.resolve(__dirname, '..', '.env'), quiet: true });

const logger = new Logger('Config');

export class Config {
  [key: string]: any;

  debugLogging = 'debug';
  'server.port' = '8080';
  'jhipster.clientApp.name' = 'bloomApp';
  'jhipster.registry.password' = '';
  'jhipster.security.authentication.jwt.base64-secret' = '';
  'jhipster.security.authentication.jwt.token-validity-in-seconds' = 86400;
  'jhipster.security.authentication.jwt.token-validity-in-seconds-for-remember-me' = 2592000;
  'jhipster.security.authentication.jwt.hash-salt-or-rounds' = 10;
  'jhipster.mail.base-url' = 'http://127.0.0.1:${server.port}';
  'jhipster.mail.from' = 'bloomApp@localhost';
  'jhipster.swagger.default-include-pattern' = '/api/.*';
  'jhipster.swagger.title' = 'bloomApp API';
  'jhipster.swagger.description' = 'bloomApp API documentation';
  'jhipster.swagger.version' = '0.0.1';
  'jhipster.swagger.path' = '/api/v2/api-docs';
  'eureka.client.enabled' = false;
  'eureka.client.healthcheck.enabled' = false;
  'eureka.client.fetch-registry' = false;
  'eureka.client.register-with-eureka' = false;
  'eureka.client.instance-info-replication-interval-seconds' = 10;
  'eureka.client.registry-fetch-interval-seconds' = 10;
  'eureka.instance.appname' = 'bloomApp';
  'eureka.instance.instanceId' = 'bloomApp:${random.value}';
  'eureka.instance.lease-renewal-interval-in-seconds' = 5;
  'eureka.instance.lease-expiration-duration-in-seconds' = 10;
  'eureka.instance.prefer-ip-address' = true;
  'eureka.client.service-url.defaultZone' = '';
  'cloud.config.uri' = '';
  'cloud.config.name' = 'bloomApp';
  'cloud.config.profile' = 'prod';
  'cloud.config.label' = 'master';

  constructor(properties: Record<string, any>) {
    this.addAll(properties);
  }

  public get(key: string): any {
    return this[key];
  }

  public addAll(properties: Record<string, any>): any {
    properties = objectToArray(properties);
    for (const property in properties) {
      if (properties.hasOwnProperty(property)) {
        this[property] = properties[property];
      }
    }
    this.applyEnvironment();
    this.postProcess();
  }

  /**
   * Environment variables override the properties, like the relaxed binding of Spring Boot: a property is set by its
   * name in upper case with the dots as underscores and the dashes removed, like JHIPSTER_MAIL_BASEURL for
   * jhipster.mail.base-url, or the dashes as underscores, like JHIPSTER_MAIL_BASE_URL.
   */
  private applyEnvironment(): void {
    for (const property of Object.keys(this)) {
      const name = property.toUpperCase().replace(/\./g, '_');
      const value = process.env[name.replace(/-/g, '')] ?? process.env[name.replace(/-/g, '_')];
      if (value !== undefined) {
        const current = this[property];
        this[property] = typeof current === 'number' ? Number(value) : typeof current === 'boolean' ? value === 'true' : value;
      }
    }
    if (!this['jhipster.security.authentication.jwt.base64-secret'] && process.env.JWT_SECRET) {
      this['jhipster.security.authentication.jwt.base64-secret'] = process.env.JWT_SECRET;
    }
  }

  public postProcess(): any {
    const variables = { ...this, ...process.env };
    for (const property in this) {
      if (this.hasOwnProperty(property)) {
        const value = this[property];
        const processedValue = this.processTemplate(value, variables);
        this[property] = processedValue;
      }
    }
  }

  private processTemplate(template: any, variables: Record<string, any>): any {
    // console.log(template);
    if (typeof template === 'string') {
      return template.replace(new RegExp('\\${[^{]+}', 'g'), name => variables[name.substring(2, name.length - 1)]);
    }
    return template;
  }
}

const backendEnv = process.env.BACKEND_ENV || 'dev';
const yamlConfigPath = path.join(__dirname, 'config', 'application.yml');
const envYamlConfigPath = path.join(__dirname, 'config', `application-${backendEnv}.yml`);

const yamlConfig = yaml.load(fs.readFileSync(yamlConfigPath, 'utf8'));
logger.log(`Actual process.env.BACKEND_ENV value: ${backendEnv}`);
logger.log('Standard allowed values are: dev, test or prod');
logger.log('if you run with a non standard BACKEND_ENV value, remember to add your application-{process.env.BACKEND_ENV}.yml file');
if (!fs.existsSync(envYamlConfigPath)) {
  logger.error(`An application-${backendEnv}.yml file with your process.env.BACKEND_ENV value does not exist under config folder!`);
}
const envYamlConfig = yaml.load(fs.readFileSync(envYamlConfigPath, 'utf8'));

const config = new Config({ ...objectToArray(yamlConfig), ...objectToArray(envYamlConfig), ipAddress: ipAddress() });

export function getJwtSecret(): string {
  const secret = config.get('jhipster.security.authentication.jwt.base64-secret');
  const env = process.env.BACKEND_ENV || 'dev';
  if (!secret || typeof secret !== 'string' || secret.trim().length < 32) {
    throw new Error(
      `Missing or weak JWT secret for BACKEND_ENV="${env}". Set JHIPSTER_SECURITY_AUTHENTICATION_JWT_BASE64_SECRET (or JWT_SECRET) to a Base64-encoded secret of at least 32 characters (e.g., \`openssl rand -base64 64\`).`,
    );
  }
  return secret;
}

export { config };

function objectToArray(source: any, currentKey?: string, target?: Record<string, any>): Record<string, any> {
  target = target || {};
  for (const property in source) {
    if (source.hasOwnProperty(property)) {
      const newKey = currentKey ? `${currentKey}.${property}` : property;
      const newVal = source[property];

      if (typeof newVal === 'object') {
        objectToArray(newVal, newKey, target);
      } else {
        target[newKey] = newVal;
      }
    }
  }
  return target;
}

function ipAddress(): any {
  const interfaces = require('os').networkInterfaces();
  for (const dev in interfaces) {
    if (interfaces.hasOwnProperty(dev)) {
      const iface = interfaces[dev];
      for (const alias of iface) {
        if (alias.family === 'IPv4' && alias.address !== '127.0.0.1' && !alias.internal) {
          return alias.address;
        }
      }
    }
  }

  return null;
}
