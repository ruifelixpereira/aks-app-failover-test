import { loadModule } from '../support/moduleLoader'
import * as cardsHarness from '../support/cardsHarness'

const middlewareModule = loadModule<any>(
  ['../../src/middleware/correlationId', '../../middleware/correlationId'],
  cardsHarness,
)
const correlationIdMiddleware =
  middlewareModule.correlationIdMiddleware ?? middlewareModule.default

describe('cards correlationId middleware', () => {
  afterEach(() => {
    jest.clearAllMocks()
  })

  it('adds a correlation ID when one is missing', () => {
    const req: any = { headers: {} }
    const res: any = { setHeader: jest.fn() }
    const next = jest.fn()

    correlationIdMiddleware(req, res, next)

    expect(typeof req.headers['x-correlation-id']).toBe('string')
    expect(req.headers['x-correlation-id']).toHaveLength(36)
    expect(res.setHeader).toHaveBeenCalledWith(
      'x-correlation-id',
      req.headers['x-correlation-id'],
    )
    expect(next).toHaveBeenCalledTimes(1)
  })

  it('passes through an existing correlation ID', () => {
    const req: any = { headers: { 'x-correlation-id': 'corr-existing' } }
    const res: any = { setHeader: jest.fn() }
    const next = jest.fn()

    correlationIdMiddleware(req, res, next)

    expect(req.headers['x-correlation-id']).toBe('corr-existing')
    expect(res.setHeader).toHaveBeenCalledWith(
      'x-correlation-id',
      'corr-existing',
    )
    expect(next).toHaveBeenCalledTimes(1)
  })
})
