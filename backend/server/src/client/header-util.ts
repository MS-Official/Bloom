import { URL } from 'url';

import { Response } from 'express';

import { config } from '../config';
import { BaseEntity } from '../domain/base/base.entity';
import { Page } from '../domain/base/pagination.entity';

const applicationName = config.get('jhipster.clientApp.name');
const enableTranslation = true;

export class HeaderUtil {
  static createAlert(res: Response, message: string, param: string): any {
    res.set(`X-${applicationName}-alert`, message);
    res.set(`X-${applicationName}-params`, param);
  }

  static addEntityCreatedHeaders(res: Response, entityName: string, param: string | number | undefined): any {
    res.status(201);
    const message = enableTranslation
      ? `${applicationName}.${entityName}.created`
      : `A new ${entityName} is created with identifier ${param}`;
    this.createAlert(res, message, String(param));
  }

  static addEntityUpdatedHeaders(res: Response, entityName: string, param: string | number | undefined): any {
    res.status(200);
    const message = enableTranslation ? `${applicationName}.${entityName}.updated` : `A ${entityName} is updated with identifier ${param}`;
    this.createAlert(res, message, String(param));
  }

  static addEntityDeletedHeaders(res: Response, entityName: string, param: string | number | undefined): any {
    res.status(204);
    const message = enableTranslation ? `${applicationName}.${entityName}.deleted` : `A ${entityName} is deleted with identifier ${param}`;
    this.createAlert(res, message, String(param));
  }

  static addPaginationHeaders<T extends BaseEntity>(res: Response, page: Page<T>): any {
    const { url } = res.req;
    res.set('X-Total-Count', page.total.toString());
    const pageNumber = page.pageable.page;
    const pageSize = Math.max(1, page.pageable.size);
    const totalPages = Math.max(1, Math.ceil(page.total / pageSize));
    const lastPage = totalPages - 1;
    const links: string[] = [];
    if (pageNumber < lastPage) {
      links.push(this.prepareLink(url, pageNumber + 1, pageSize, 'next'));
    }
    if (pageNumber > 0) {
      links.push(this.prepareLink(url, Math.min(pageNumber - 1, lastPage), pageSize, 'prev'));
    }
    links.push(this.prepareLink(url, lastPage, pageSize, 'last'));
    links.push(this.prepareLink(url, 0, pageSize, 'first'));
    res.set('Link', links.join(','));
  }

  private static prepareLink(url: string, pageNumber: number, pageSize: number, relType: string): string {
    const link = new URL(`http://localhost${url}`);
    link.searchParams.set('page', String(pageNumber));
    link.searchParams.set('size', String(pageSize));
    return `<${link.toString().replace('http://localhost', '')}>; rel="${relType}"`;
  }
}
