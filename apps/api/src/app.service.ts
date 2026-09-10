import { Injectable } from '@nestjs/common'

@Injectable()
export class AppService {
  getInfo() {
    return { name: 'fulala-api', version: '0.1.0' }
  }
}
